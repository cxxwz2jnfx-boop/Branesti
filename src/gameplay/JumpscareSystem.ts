import type { EventBus } from '../core/EventBus';
import type { ScareBudget } from './ScareBudget';

export type JumpscareKind = 'pandar' | 'chioara' | 'shadow_flicker';

/**
 * Atmospheric Survival-Horror Jumpscare & Strobe Lighting Controller:
 * - Zero dynamic PointLights (drives existing FlashlightSystem strobe multiplier + chromatic spike + SVG/CSS ghost flash -> 100 FPS)
 * - Strictly enforces ScareBudget (no double jumpscare within 3 minutes; respects post-chase calm)
 */
export class JumpscareSystem {
  private overlayEl: HTMLDivElement;
  private activeKind: JumpscareKind | null = null;
  private activeTimer = 0;
  private activeDuration = 0.45;
  private pandarCooldown = 0;
  private chioaraCooldown = 0;
  private ambientScareTimer = 48;
  private budget: ScareBudget | null = null;
  private reduceFlashing = false;
  private noJumpscare = false;

  constructor(
    uiRoot: HTMLElement,
    private bus: EventBus
  ) {
    this.overlayEl = document.createElement('div');
    this.overlayEl.className = 'jumpscare-overlay hidden';
    uiRoot.appendChild(this.overlayEl);
  }

  public setScareBudget(budget: ScareBudget): void {
    this.budget = budget;
  }

  public setAccessibility(reduceFlashing: boolean, noJumpscare: boolean): void {
    this.reduceFlashing = reduceFlashing;
    this.noJumpscare = noJumpscare;
  }

  public reset(): void {
    this.activeKind = null;
    this.activeTimer = 0;
    this.pandarCooldown = 10;
    this.chioaraCooldown = 0;
    this.ambientScareTimer = 46;
    this.overlayEl.classList.add('hidden');
  }

  public trigger(kind: JumpscareKind, onShake?: (amt: number) => void, bypassBudget = false): boolean {
    if (kind === 'pandar' && this.pandarCooldown > 0) return false;
    if (kind === 'chioara' && this.chioaraCooldown > 0) return false;
    const nowSec = performance.now() / 1000;
    if (!bypassBudget && this.budget) {
      if (kind === 'shadow_flicker') {
        if (!this.budget.canTriggerMinor(nowSec)) return false;
        this.budget.recordMinor(nowSec);
      } else {
        if (!this.budget.canTriggerJumpscare(nowSec)) return false;
        this.budget.recordJumpscare(nowSec);
      }
    }

    if (this.noJumpscare) {
      this.activeKind = 'shadow_flicker';
      this.activeDuration = 0.25;
      this.activeTimer = 0.25;
      this.bus.emit('sfxTrigger', { id: 'ghost_whisper', volume: 0.45 });
      this.overlayEl.innerHTML = `<div class="js-flash js-flash-dark" style="opacity:0.2;"></div>`;
      this.overlayEl.classList.remove('hidden');
      return true;
    }

    this.activeKind = kind;
    if (kind === 'pandar') {
      this.activeDuration = 0.52;
      this.activeTimer = 0.52;
      this.pandarCooldown = 34;
      onShake?.(this.reduceFlashing ? 0.25 : 0.75);
      this.bus.emit('sfxTrigger', { id: 'jumpscare_stinger', volume: 0.92 });
      this.renderGraphic('pandar');
    } else if (kind === 'chioara') {
      this.activeDuration = 0.42;
      this.activeTimer = 0.42;
      this.chioaraCooldown = 12;
      onShake?.(this.reduceFlashing ? 0.2 : 0.5);
      this.bus.emit('sfxTrigger', { id: 'chioara_giggle', volume: 0.88 });
      this.renderGraphic('chioara');
    } else {
      this.activeDuration = 0.34;
      this.activeTimer = 0.34;
      onShake?.(0.22);
      const sounds = ['ghost_whisper', 'metal_scrape', 'distant_scream'];
      this.bus.emit('sfxTrigger', { id: sounds[Math.floor(Math.random() * sounds.length)], volume: 0.72 });
      this.renderGraphic('shadow_flicker');
    }
    if (this.reduceFlashing) {
      this.overlayEl.querySelectorAll('.js-flash').forEach((f) => ((f as HTMLElement).style.opacity = '0.12'));
    }
    this.overlayEl.classList.remove('hidden');
    return true;
  }

  private renderGraphic(kind: JumpscareKind): void {
    if (kind === 'pandar') {
      this.overlayEl.innerHTML = `
        <div class="js-flash js-flash-crimson"></div>
        <svg class="js-face-svg" viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice">
          <ellipse cx="200" cy="118" rx="145" ry="22" fill="#040508" opacity="0.92"/>
          <path d="M126 116 L146 58 L254 58 L274 116 Z" fill="#06080d" opacity="0.94"/>
          <ellipse cx="200" cy="212" rx="78" ry="102" fill="#0a0c10" opacity="0.9"/>
          <ellipse cx="166" cy="196" rx="18" ry="13" fill="#010203"/>
          <ellipse cx="234" cy="196" rx="18" ry="13" fill="#010203"/>
          <circle cx="166" cy="196" r="6" fill="#d4fbff"/>
          <circle cx="234" cy="196" r="6" fill="#d4fbff"/>
          <path d="M158 260 Q200 286 242 260 Q200 274 158 260 Z" fill="#020305"/>
        </svg>
      `;
    } else if (kind === 'chioara') {
      this.overlayEl.innerHTML = `
        <div class="js-flash js-flash-ice"></div>
        <svg class="js-face-svg" viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice">
          <path d="M90 400 L110 110 Q200 40 290 110 L310 400 Z" fill="#07080e" opacity="0.88"/>
          <ellipse cx="200" cy="198" rx="68" ry="90" fill="#c4ced8" opacity="0.85"/>
          <ellipse cx="166" cy="186" rx="19" ry="16" fill="#040507"/>
          <circle cx="236" cy="186" r="24" fill="#dff6ff" stroke="#53c8ff" stroke-width="4"/>
          <circle cx="236" cy="186" r="12" fill="#1e80c8"/>
          <circle cx="236" cy="186" r="5" fill="#030508"/>
          <circle cx="243" cy="179" r="3.5" fill="#ffffff"/>
          <ellipse cx="200" cy="248" rx="16" ry="26" fill="#040507"/>
        </svg>
      `;
    } else {
      this.overlayEl.innerHTML = `<div class="js-flash js-flash-dark"></div>`;
    }
  }

  /**
   * Returns 0..2.2 dynamic strobe multiplier for the player's flashlight during a horror scare
   */
  public getFlashlightStrobeMultiplier(timeSec: number): number {
    if (this.reduceFlashing) return 1.0;
    if (this.activeTimer <= 0 || !this.activeKind) return 1.0;
    const wave = Math.sin(timeSec * 68);
    if (this.activeKind === 'shadow_flicker') {
      return wave > 0.15 ? 0.12 : 1.0;
    }
    return wave > 0 ? 1.85 : 0.05;
  }

  public getChromaticBoost(): number {
    if (this.activeTimer <= 0) return 0;
    return (this.activeTimer / Math.max(0.05, this.activeDuration)) * 65;
  }

  public update(
    dt: number,
    ctx: {
      isExterior: boolean;
      creaturesEnabled: boolean;
      sanity: number;
      pandarDist: number;
      distFromPark: number;
      wardIntegrity?: number;
      onShake: (amt: number) => void;
    }
  ): void {
    this.pandarCooldown = Math.max(0, this.pandarCooldown - dt);
    this.chioaraCooldown = Math.max(0, this.chioaraCooldown - dt);

    if (this.activeTimer > 0) {
      this.activeTimer -= dt;
      const ratio = Math.max(0, this.activeTimer / Math.max(0.05, this.activeDuration));
      this.overlayEl.style.opacity = Math.min(1, ratio * 1.45).toFixed(2);
      if (this.activeTimer <= 0) {
        this.activeKind = null;
        this.overlayEl.classList.add('hidden');
      }
      return;
    }

    if (!ctx.creaturesEnabled) return;

    // Unwarded interior tension: faint window knocks and sudden flashlight dip at night
    if (!ctx.isExterior) {
      if ((ctx.wardIntegrity ?? 100) < 40 || ctx.sanity < 65) {
        this.ambientScareTimer -= dt * 0.75;
        if (this.ambientScareTimer <= 0) {
          this.ambientScareTimer = 38 + Math.random() * 32;
          this.bus.emit('sfxTrigger', { id: 'glass_knock', volume: 0.72 });
          this.trigger('shadow_flicker', ctx.onShake);
        }
      }
      return;
    }

    // Sudden close-range Oliver Varga Leonard lunge scare
    if (ctx.pandarDist < 10.5 && this.pandarCooldown <= 0) {
      this.trigger('pandar', ctx.onShake);
      return;
    }

    // Slow-burn nocturnal whispers and flashlight flicker away from the central park
    if (ctx.distFromPark > 52 || ctx.sanity < 76) {
      this.ambientScareTimer -= dt;
      if (this.ambientScareTimer <= 0) {
        this.ambientScareTimer = 36 + Math.random() * 34;
        this.trigger('shadow_flicker', ctx.onShake);
      }
    }
  }

  public dispose(): void {
    this.overlayEl.remove();
  }
}
