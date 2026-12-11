import { RO } from '../config/Strings_RO';

/**
 * Center-screen Day transition cards:
 * - 00:00: Day N + one-line Romanian mood subtitle
 * - 06:00: Dawn survived + Days survived: N
 */
export class DayTransitionOverlay {
  private root: HTMLDivElement;
  private titleEl: HTMLDivElement;
  private subEl: HTMLDivElement;
  private timer = 0;
  private onDone: (() => void) | null = null;

  constructor(uiRoot: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'day-card-overlay hidden';
    this.titleEl = document.createElement('div');
    this.titleEl.className = 'day-card-title';
    this.subEl = document.createElement('div');
    this.subEl.className = 'day-card-sub';
    this.root.append(this.titleEl, this.subEl);

    this.root.addEventListener('click', () => this.finishNow());
    uiRoot.appendChild(this.root);
  }

  public showDayCard(day: number, onDone: () => void): void {
    const mood = RO.DAY_CARDS.MOODS[Math.min(RO.DAY_CARDS.MOODS.length - 1, Math.max(0, day - 1))];
    this.titleEl.textContent = `${RO.HUD.DAY_PREFIX} ${day}`;
    this.subEl.textContent = mood;
    this.open(2.4, onDone);
  }

  public showDawnCard(nightsSurvived: number, onDone: () => void): void {
    this.titleEl.textContent = RO.DAY_CARDS.DAWN_TITLE;
    this.subEl.textContent = `${RO.DAY_CARDS.SURVIVED_LABEL}: ${nightsSurvived}`;
    this.open(2.6, onDone);
  }

  private open(seconds: number, onDone: () => void): void {
    this.onDone = onDone;
    this.timer = seconds;
    this.root.classList.remove('hidden');
  }

  public update(dt: number): void {
    if (this.timer <= 0) return;
    this.timer -= dt;
    if (this.timer <= 0) {
      this.finishNow();
    }
  }

  public finishNow(): void {
    if (this.root.classList.contains('hidden')) return;
    this.timer = 0;
    this.root.classList.add('hidden');
    const cb = this.onDone;
    this.onDone = null;
    cb?.();
  }

  public dispose(): void {
    this.root.remove();
  }
}
