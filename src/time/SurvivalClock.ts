import {
  CONSTANTS,
  computeCordonLevel,
  computeDread,
  isRupturaDay,
  type DayPhase,
} from '../config/Constants';
import type { EventBus } from '../core/EventBus';

export interface ClockSnapshot {
  day: number;
  hour: number;
  nightsSurvived: number;
  cordonLevel: number;
  phase: DayPhase;
}

/**
 * Canonical Survival Clock.
 * Default: 20 real min / 24h in-game. Start: Day 1, 16:00.
 * Day increments at 00:00 (Ruptura at Day 8, 15, 22, ...).
 * nightsSurvived increments at 06:00 if alive and free.
 * CL = min(6, 1 + floor((day - 1) / 7)).
 */
export class SurvivalClock {
  public day: number = CONSTANTS.TIME.START_DAY;
  public hour: number = CONSTANTS.TIME.START_HOUR;
  public nightsSurvived = 0;
  public dayLengthMinutes: number = CONSTANTS.TIME.DEFAULT_DAY_LENGTH_MIN;
  public timeScale = 1.0; // 8.0 during "Vegheaza" fast-forward
  public lethalRupturaAtDay8 = false;

  private lastPhase: DayPhase = 'ZI';
  private bus: EventBus;
  private sirenFiredDay = 0;
  private bellsFiredDay = 0;
  private morningShiftFiredDay = 0;

  constructor(bus: EventBus) {
    this.bus = bus;
    this.lastPhase = this.computePhase(this.hour);
  }

  public get cordonLevel(): number {
    return computeCordonLevel(this.day);
  }

  public get dread(): number {
    return computeDread(this.cordonLevel, this.nightsSurvived);
  }

  public get phase(): DayPhase {
    return this.computePhase(this.hour);
  }

  public get isCurfew(): boolean {
    return this.hour >= CONSTANTS.TIME.CURFEW_START || this.hour < CONSTANTS.TIME.CURFEW_END;
  }

  public get isNight(): boolean {
    return this.hour >= CONSTANTS.TIME.PHASE_NIGHT_START || this.hour < CONSTANTS.TIME.PHASE_DAWN_START;
  }

  public get formattedTime(): string {
    const h = Math.floor(this.hour) % 24;
    const m = Math.floor((this.hour - Math.floor(this.hour)) * 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  public computePhase(h: number): DayPhase {
    const wrapped = ((h % 24) + 24) % 24;
    if (wrapped >= CONSTANTS.TIME.PHASE_DAY_START && wrapped < CONSTANTS.TIME.PHASE_DUSK_START) return 'ZI';
    if (wrapped >= CONSTANTS.TIME.PHASE_DUSK_START && wrapped < CONSTANTS.TIME.PHASE_NIGHT_START) return 'AMURG';
    if (wrapped >= CONSTANTS.TIME.PHASE_DAWN_START && wrapped < CONSTANTS.TIME.PHASE_DAY_START) return 'ZORI';
    return 'NOAPTE';
  }

  public reset(lethalCampaign = false): void {
    this.day = CONSTANTS.TIME.START_DAY;
    this.hour = CONSTANTS.TIME.START_HOUR;
    this.nightsSurvived = 0;
    this.timeScale = 1.0;
    this.lethalRupturaAtDay8 = lethalCampaign;
    this.sirenFiredDay = 0;
    this.bellsFiredDay = 0;
    this.morningShiftFiredDay = 0;
    this.lastPhase = this.computePhase(this.hour);
  }

  public setTime(day: number, hour: number): void {
    this.day = Math.max(1, Math.floor(day));
    this.hour = ((hour % 24) + 24) % 24;
    this.lastPhase = this.computePhase(this.hour);
    this.bus.emit('phaseChanged', { phase: this.lastPhase, day: this.day, hour: this.hour });
  }

  /**
   * Advances simulation clock by real dt seconds. Returns in-game hours elapsed.
   */
  public update(dt: number, playerAliveAndFree = true): number {
    const hoursPerRealSecond = 24 / (Math.max(1, this.dayLengthMinutes) * 60);
    const deltaHours = dt * hoursPerRealSecond * this.timeScale;
    this.advanceHours(deltaHours, playerAliveAndFree);
    return deltaHours;
  }

  public advanceHours(deltaHours: number, playerAliveAndFree = true): void {
    if (deltaHours <= 0) return;
    // Step in <= 0.25h increments so midnight, dawn, siren, and Ruptura events never get skipped
    let rem = deltaHours;
    while (rem > 0) {
      const step = Math.min(0.25, rem);
      rem -= step;
      const prevHour = this.hour;
      let nextHour = prevHour + step;

      // Evening town-hall siren at 18:45
      if (prevHour < CONSTANTS.TIME.SIREN_HOUR && nextHour >= CONSTANTS.TIME.SIREN_HOUR && this.sirenFiredDay !== this.day) {
        this.sirenFiredDay = this.day;
        this.bus.emit('sfxTrigger', { id: 'town_siren' });
      }

      // Distant Manastirea Pasarea bells at 03:00
      if (prevHour < CONSTANTS.TIME.BELLS_HOUR && nextHour >= CONSTANTS.TIME.BELLS_HOUR && this.bellsFiredDay !== this.day) {
        this.bellsFiredDay = this.day;
        this.bus.emit('sfxTrigger', { id: 'monastery_bells' });
      }

      // 06:00 Dawn / Morning survival increment & autosave
      if (prevHour < CONSTANTS.TIME.PHASE_DAY_START && nextHour >= CONSTANTS.TIME.PHASE_DAY_START) {
        if (playerAliveAndFree && this.day > 1) {
          this.nightsSurvived += 1;
        }
        this.bus.emit('morning', { day: this.day, nightsSurvived: this.nightsSurvived });
      }

      // 06:30 Schimbul de Dimineata
      if (
        prevHour < CONSTANTS.TIME.MORNING_SHIFT_HOUR &&
        nextHour >= CONSTANTS.TIME.MORNING_SHIFT_HOUR &&
        this.morningShiftFiredDay !== this.day
      ) {
        this.morningShiftFiredDay = this.day;
      }

      // 00:00 Midnight rollover
      if (nextHour >= 24) {
        nextHour -= 24;
        this.day += 1;
        const ruptura = isRupturaDay(this.day);
        this.hour = nextHour;
        this.bus.emit('midnight', { day: this.day, isRuptura: ruptura });
        this.bus.emit('dayStarted', { day: this.day, cordonLevel: this.cordonLevel });
        if (ruptura) {
          this.timeScale = 1.0;
          this.bus.emit('rupturaDue', {
            day: this.day,
            cordonLevel: this.cordonLevel,
            lethal: this.lethalRupturaAtDay8 && this.day >= 8,
          });
        }
      } else {
        this.hour = nextHour;
      }

      const newPhase = this.computePhase(this.hour);
      if (newPhase !== this.lastPhase) {
        this.lastPhase = newPhase;
        this.bus.emit('phaseChanged', { phase: newPhase, day: this.day, hour: this.hour });
        if (newPhase === 'AMURG') this.bus.emit('duskStarted', { day: this.day });
        else if (newPhase === 'NOAPTE') this.bus.emit('nightStarted', { day: this.day });
        else if (newPhase === 'ZORI') this.bus.emit('dawnStarted', { day: this.day, nightsSurvived: this.nightsSurvived });
      }
    }
  }

  public wouldSkipTriggerRuptura(targetHour: number): boolean {
    const crossesMidnight = targetHour <= this.hour;
    const nextDay = crossesMidnight ? this.day + 1 : this.day;
    return crossesMidnight && isRupturaDay(nextDay);
  }

  public skipToHour(targetHour: number, playerAliveAndFree = true): number {
    const delta = targetHour > this.hour ? targetHour - this.hour : 24 - this.hour + targetHour;
    this.advanceHours(delta, playerAliveAndFree);
    return delta;
  }

  public snapshot(): ClockSnapshot {
    return {
      day: this.day,
      hour: this.hour,
      nightsSurvived: this.nightsSurvived,
      cordonLevel: this.cordonLevel,
      phase: this.phase,
    };
  }

  public restore(s: Partial<ClockSnapshot>): void {
    if (typeof s.day === 'number') this.day = Math.max(1, Math.floor(s.day));
    if (typeof s.hour === 'number') this.hour = ((s.hour % 24) + 24) % 24;
    if (typeof s.nightsSurvived === 'number') this.nightsSurvived = Math.max(0, Math.floor(s.nightsSurvived));
    this.lastPhase = this.computePhase(this.hour);
  }
}
