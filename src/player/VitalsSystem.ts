import { CONSTANTS } from '../config/Constants';
import type { EventBus } from '../core/EventBus';

export interface VitalsSnapshot {
  health: number;
  sanity: number;
  hunger: number;
  stamina: number;
  hallucinationClearTimer: number;
  dead: boolean;
}

/**
 * Player Vitals System.
 */
export class VitalsSystem {
  public health = 100;
  public sanity = 100;
  public hunger = 100;
  public stamina = 100;
  public hallucinationClearTimer = 0;
  public dead = false;
  public godMode = false;

  private staminaRegenDelay = 0;
  private starvationAccum = 0;
  private drainScale = 1.0;
  public staminaRegenMult = 1.0;
  public sanityDrainMult = 1.0;
  public healMult = 1.0;
  private bus: EventBus;

  constructor(bus: EventBus) {
    this.bus = bus;
  }

  public setDrainScale(scale: number): void {
    this.drainScale = Math.max(0, scale);
  }

  public reset(): void {
    this.health = 100;
    this.sanity = 100;
    this.hunger = 100;
    this.stamina = 100;
    this.hallucinationClearTimer = 0;
    this.staminaRegenDelay = 0;
    this.starvationAccum = 0;
    this.dead = false;
    this.emit();
  }

  public damage(amount: number, source: string): void {
    if (this.dead || this.godMode || amount <= 0) return;
    this.health = Math.max(0, this.health - amount);
    this.bus.emit('playerDamaged', { amount, source });
    this.emit();
    if (this.health <= 0) {
      this.dead = true;
      this.bus.emit('playerDied', { reason: source });
    }
  }

  public heal(amount: number): void {
    if (this.dead) return;
    this.health = Math.min(CONSTANTS.VITALS.MAX, this.health + amount * this.healMult);
    this.emit();
  }

  public restoreHunger(amount: number): void {
    this.hunger = Math.min(CONSTANTS.VITALS.MAX, this.hunger + amount);
    this.emit();
  }

  public addStamina(amount: number): void {
    this.stamina = Math.min(CONSTANTS.VITALS.MAX, this.stamina + amount);
    this.emit();
  }

  public adjustSanity(delta: number): void {
    if (this.dead) return;
    this.sanity = Math.max(0, Math.min(CONSTANTS.VITALS.MAX, this.sanity + delta));
    this.emit();
  }

  public applyCalmante(): void {
    this.adjustSanity(35);
    this.hallucinationClearTimer = 90;
  }

  public applyRest(): void {
    this.hunger = Math.max(0, this.hunger - CONSTANTS.VITALS.REST_HUNGER_COST * this.drainScale);
    this.heal(CONSTANTS.VITALS.REST_HEALTH_GAIN);
    this.adjustSanity(CONSTANTS.VITALS.REST_SANITY_GAIN);
  }

  public isHallucinating(): boolean {
    return this.sanity < CONSTANTS.VITALS.SANITY_HALLUCINATION_THRESHOLD && this.hallucinationClearTimer <= 0;
  }

  public update(
    dt: number,
    inGameHoursDelta: number,
    ctx: {
      sprinting: boolean;
      inPitchDarkOutdoorsAtNight: boolean;
      nearCreatureWithin15m: boolean;
      inLitWardedInterior: boolean;
      radioOn: boolean;
    }
  ): void {
    if (this.dead) return;

    if (this.hallucinationClearTimer > 0) {
      this.hallucinationClearTimer = Math.max(0, this.hallucinationClearTimer - dt);
    }

    // Stamina drain & delayed regen
    if (ctx.sprinting) {
      this.stamina = Math.max(0, this.stamina - CONSTANTS.PLAYER.STAMINA_DRAIN_PER_SEC * dt);
      this.staminaRegenDelay = CONSTANTS.PLAYER.STAMINA_REGEN_DELAY;
    } else {
      if (this.staminaRegenDelay > 0) {
        this.staminaRegenDelay -= dt;
      } else {
        this.stamina = Math.min(100, this.stamina + CONSTANTS.PLAYER.STAMINA_REGEN_PER_SEC * this.staminaRegenMult * dt);
      }
    }

    if (this.drainScale <= 0 || this.godMode) {
      if (this.godMode) {
        this.health = 100;
        this.sanity = 100;
        this.hunger = 100;
        this.stamina = 100;
      }
      this.emit();
      return;
    }

    // Hunger drain per in-game hour
    const hungerRate =
      CONSTANTS.VITALS.HUNGER_DRAIN_PER_GAME_HOUR +
      (ctx.sprinting ? CONSTANTS.VITALS.HUNGER_SPRINT_EXTRA_PER_GAME_HOUR : 0);
    this.hunger = Math.max(0, this.hunger - hungerRate * inGameHoursDelta * this.drainScale);

    // Starvation health drain at Hunger = 0 (-1 per 10 s)
    if (this.hunger <= 0.01) {
      this.starvationAccum += dt * CONSTANTS.VITALS.STARVATION_HEALTH_DRAIN_PER_SEC * this.drainScale;
      if (this.starvationAccum >= 1) {
        const drop = Math.floor(this.starvationAccum);
        this.starvationAccum -= drop;
        this.damage(drop, 'starvation');
      }
    } else {
      this.starvationAccum = 0;
    }

    // Sanity drain & recovery
    let sanityDelta = 0;
    if (ctx.inLitWardedInterior) {
      sanityDelta += CONSTANTS.VITALS.SANITY_LIT_WARDED_RECOVER_PER_SEC * dt;
    } else if (ctx.radioOn) {
      sanityDelta += 0.55 * dt;
    } else {
      if (ctx.inPitchDarkOutdoorsAtNight) {
        sanityDelta -= CONSTANTS.VITALS.SANITY_DARK_OUTDOOR_DRAIN_PER_SEC * this.drainScale * this.sanityDrainMult * dt;
      }
      if (ctx.nearCreatureWithin15m) {
        sanityDelta -= CONSTANTS.VITALS.SANITY_CREATURE_DRAIN_PER_SEC * this.drainScale * this.sanityDrainMult * dt;
      }
    }

    if (sanityDelta !== 0) {
      this.sanity = Math.max(0, Math.min(100, this.sanity + sanityDelta));
    }

    // Faint episode at Sanity 0 (+2 h time skip, -15 Health, wake on spot with 30 sanity)
    if (this.sanity <= 0 && !this.dead) {
      this.sanity = 30;
      this.damage(CONSTANTS.VITALS.FAINT_HEALTH_PENALTY, 'faint');
      if (!this.dead) {
        this.bus.emit('playerFainted', { hoursLost: CONSTANTS.VITALS.FAINT_TIME_SKIP_HOURS });
      }
    }

    this.emit();
  }

  public snapshot(): VitalsSnapshot {
    return {
      health: this.health,
      sanity: this.sanity,
      hunger: this.hunger,
      stamina: this.stamina,
      hallucinationClearTimer: this.hallucinationClearTimer,
      dead: this.dead,
    };
  }

  public restore(snap: Partial<VitalsSnapshot>): void {
    if (typeof snap.health === 'number') this.health = Math.max(1, Math.min(100, snap.health));
    if (typeof snap.sanity === 'number') this.sanity = Math.max(0, Math.min(100, snap.sanity));
    if (typeof snap.hunger === 'number') this.hunger = Math.max(0, Math.min(100, snap.hunger));
    if (typeof snap.stamina === 'number') this.stamina = Math.max(0, Math.min(100, snap.stamina));
    this.dead = this.health <= 0;
    this.emit();
  }

  private emit(): void {
    this.bus.emit('vitalsChanged', {
      health: this.health,
      sanity: this.sanity,
      hunger: this.hunger,
      stamina: this.stamina,
    });
  }
}
